"""Builds the unsigned shortcuts: python health-shortcut/make.py OUTPUT [ring]

"Ascend Sync" only reads. With "ring" it is "Ascend Ring", which first opens Gabit and waits: Gabit writes to Apple
Health only while it is open. Seen on the iPhone: everything was written within 2 seconds of opening it. The rest of
the wait is for the ring to hand over its night.

The shortcut runs on the iPhone. It reads Apple Health and opens beastmode://health?d=... with the numbers
(health?from=ring&d=... from Ascend Ring).
src/lib/health.ts reads them. It holds no personal data, and the numbers go straight to the app, never over the internet.

A kind that Apple Health has never had a value for shows an alert, and that alert ends the whole shortcut before
anything is sent. Seen on the iPhone with heart rate variability. So only kinds that are surely there are read:
the iPhone counts steps, distance and calories itself, and the ring brings sleep and heart rate.
All of it goes in one link at the very end.

Daily totals: one line per day with kind, start, end, value, unit, with tabs between them.
Everything else: whole columns, "@sleep", all starts, "@@", all values, "@@", all ends. A variable with many items
inside a text gives one line per item, so no slow loop is needed. With nothing found only the name is left.
"""

import plistlib
import sys
import uuid

DAYS = 7
RING = sys.argv[2:] == ["ring"]
RING_APP = {"BundleIdentifier": "com.gabitrn", "Name": "Gabit", "TeamIdentifier": "8CUXCKBJ55"}
RING_SECONDS = 20
# Label in the Find Health Samples list, and the kind the app knows.
# Grouped by day, Health gives its own total, so an iPhone, a ring and a watch are never counted twice.
# Only for things that add up: Shortcuts would also add up heart rates. Empty days are filled with 0, which the app skips.
DAILY = [("Steps", "steps"), ("Walking + Running Distance", "distance"), ("Active Calories", "energy")]
actions = []


def add(name, **params):
    key = str(uuid.uuid4()).upper()
    actions.append(
        {"WFWorkflowActionIdentifier": "is.workflow.actions." + name, "WFWorkflowActionParameters": {"UUID": key, **params}}
    )
    return {"OutputUUID": key, "Type": "ActionOutput", "OutputName": name}


def value(source):
    return {"Value": source, "WFSerializationType": "WFTextTokenAttachment"}


def text(*parts):
    string, places = "", {}
    for part in parts:
        if isinstance(part, str):
            string += part
        else:
            places["{%d, 1}" % len(string)] = part
            string += "\ufffc"
    return {"Value": {"string": string, "attachmentsByRange": places}, "WFSerializationType": "WFTextTokenString"}


def find(label, days=DAYS, by_day=False, most=None):
    grouping = {"WFHKSampleFilteringGroupBy": "Day", "WFHKSampleFilteringFillMissing": True} if by_day else {}
    limit = {"WFContentItemLimitNumber": most} if most else {}
    rows = [
        {
            "Bounded": True,
            "Operator": 4,
            "Property": "Type",
            "Removable": False,
            "Values": {"Enumeration": {"Value": label, "WFSerializationType": "WFStringSubstitutableState"}},
        },
        {
            "Bounded": True,
            "Operator": 1001,
            "Property": "Start Date",
            "Removable": False,
            "Values": {"Number": days, "Unit": 16},
        },
    ]
    return add(
        "filter.health.quantity",
        WFContentItemFilter={
            "Value": {
                "WFActionParameterFilterPrefix": 1,
                "WFContentPredicateBoundedDate": False,
                "WFActionParameterFilterTemplates": rows,
            },
            "WFSerializationType": "WFContentPredicateTableTemplate",
        },
        WFContentItemSortProperty="Start Date",
        WFContentItemSortOrder="Latest First",
        WFContentItemLimitEnabled=most is not None,
        **limit,
        **grouping,
    )


def lines(label, kind, **how):
    found = find(label, **how)
    loop = str(uuid.uuid4()).upper()
    item = {"Type": "Variable", "VariableName": "Repeat Item"}
    as_sample = [{"CoercionItemClass": "WFHKSampleContentItem", "Type": "WFCoercionVariableAggrandizement"}]
    add("repeat.each", GroupingIdentifier=loop, WFControlFlowMode=0, WFInput=value({**found, "Aggrandizements": as_sample}))

    def detail(name):
        return add("properties.health.quantity", WFContentItemPropertyName=name, WFInput=value(item))

    def moment(name):
        return add("format.date", WFDate=text(detail(name)), WFDateFormatStyle="ISO 8601", WFISO8601IncludeTime=True)

    start, end = moment("Start Date"), moment("End Date")
    add("gettext", WFTextActionText=text(kind, "\t", start, "\t", end, "\t", detail("Value"), "\t", detail("Unit")))
    results = add("repeat.each", GroupingIdentifier=loop, WFControlFlowMode=2)
    return add("text.combine", WFTextSeparator="New Lines", text=value(results))


ISO = {"Type": "WFDateFormatVariableAggrandizement", "WFDateFormatStyle": "ISO 8601", "WFISO8601IncludeTime": True}


def columns(label, kind, days=DAYS, most=None, ends=False):
    found = find(label, days=days, most=most)

    def column(name, *more):
        detail = {"Type": "WFPropertyVariableAggrandizement", "PropertyName": name, "PropertyUserInfo": 0}
        return {**found, "Aggrandizements": [detail, *more]}

    parts = [f"@{kind}\n", column("Start Date", ISO), "\n@@\n", column("Value")]
    if ends:
        parts += ["\n@@\n", column("End Date", ISO)]
    return add("gettext", WFTextActionText=text(*parts))


def send(*results):
    parts = []
    for result in results:
        parts += [result, "\n"]
    body = add("gettext", WFTextActionText=text(*parts))
    encoded = add("urlencode", WFEncodeMode="Encode", WFInput=text(body))
    link = add("url", WFURLActionURL=text("beastmode://health?from=ring&d=" if RING else "beastmode://health?d=", encoded))
    add("openurl", WFInput=value(link))


def build():
    if RING:
        add("openapp", WFAppIdentifier=RING_APP["BundleIdentifier"], WFSelectedApp=RING_APP)
        add("delay", WFDelayTime=RING_SECONDS)
    totals = [lines(label, kind, by_day=True) for label, kind in DAILY]
    sleep = columns("Sleep", "sleep", ends=True)
    # The newest values of the last two days, enough for one whole night.
    heart = columns("Heart Rate", "heart", days=2, most=600)
    send(*totals, sleep, heart)
    return {
        "WFWorkflowActions": actions,
        "WFWorkflowClientVersion": "3100.0.4.2",
        "WFWorkflowMinimumClientVersion": 900,
        "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowIcon": {"WFWorkflowIconStartColor": 4292093695, "WFWorkflowIconGlyphNumber": 59843},
        "WFWorkflowImportQuestions": [],
        "WFWorkflowTypes": [],
        "WFWorkflowInputContentItemClasses": [],
        "WFWorkflowHasOutputFallback": False,
        "WFWorkflowHasShortcutInputVariables": False,
    }


with open(sys.argv[1], "wb") as file:
    plistlib.dump(build(), file)
print(f"{len(actions)} actions written to {sys.argv[1]}")
