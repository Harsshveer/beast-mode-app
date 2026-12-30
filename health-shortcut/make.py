"""Builds the unsigned "Beast Mode Health" shortcut: python health-shortcut/make.py OUTPUT

The shortcut runs on the iPhone. It reads Apple Health and opens beastmode://health?d=... with the numbers.
One line per value: kind, start, end, value, unit, with tabs between them. src/lib/health.ts reads them.
It holds no personal data, and the numbers go straight to the app, never over the internet.

Finding nothing can stop a shortcut, and Shortcuts cannot catch that. So each group goes in its own link,
and the groups most likely to have data go first.
"""

import plistlib
import sys
import uuid

DAYS = 7
# Label in the Find Health Samples list, and the kind the app knows.
# Grouped by day, Health gives its own total, so an iPhone, a ring and a watch are never counted twice.
# Only for things that add up: Shortcuts would also add up heart rates. Empty days are filled with 0, which the app skips.
DAILY = [("Steps", "steps"), ("Walking + Running Distance", "distance"), ("Active Calories", "energy")]
SLEEP = ("Sleep", "sleep")
# All values of today in one line. The app makes the average.
TODAY = [("Heart Rate", "heart"), ("Heart Rate Variability", "hrv")]
# Few values, so each one of the last 7 days gets its own line.
SINGLE = [("Resting Heart Rate", "resting")]
# Not every ring has these.
RARE_TODAY = [("Oxygen Saturation", "oxygen"), ("Respiratory Rate", "breathing"), ("Body Temperature", "temperature")]
RARE_SINGLE = [
    ("VO2 Max", "vo2"),
    ("Weight", "weight"),
    ("Systolic Blood Pressure", "systolic"),
    ("Diastolic Blood Pressure", "diastolic"),
]
MOST_TODAY = 300
MOST_SINGLE = 14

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


def find(label, by_day=False, today=False, most=None):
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
            "Operator": 1002 if today else 1001,
            "Property": "Start Date",
            "Removable": False,
            "Values": {"Number": DAYS, "Unit": 16},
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


def today_line(label, kind):
    found = find(label, today=True, most=MOST_TODAY)
    values = add("properties.health.quantity", WFContentItemPropertyName="Value", WFInput=value(found))
    joined = add("text.combine", WFTextSeparator="Spaces", text=value(values))
    now = {"Type": "CurrentDate"}
    day = add("format.date", WFDate=text(now), WFDateFormatStyle="ISO 8601", WFISO8601IncludeTime=True)
    return add("gettext", WFTextActionText=text(kind, "\t", day, "\t\t", joined))


def send(*results):
    parts = []
    for result in results:
        parts += [result, "\n"]
    body = add("gettext", WFTextActionText=text(*parts))
    encoded = add("urlencode", WFEncodeMode="Encode", WFInput=text(body))
    link = add("url", WFURLActionURL=text("beastmode://health?d=", encoded))
    add("openurl", WFInput=value(link))


def build():
    send(*[lines(label, kind, by_day=True) for label, kind in DAILY])
    send(lines(*SLEEP))
    for single, today in ((SINGLE, TODAY), (RARE_SINGLE, RARE_TODAY)):
        for label, kind in today:
            send(today_line(label, kind))
        for label, kind in single:
            send(lines(label, kind, most=MOST_SINGLE))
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
