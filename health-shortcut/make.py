"""Builds the unsigned "Beast Mode Health" shortcut: python health-shortcut/make.py OUTPUT

The shortcut runs on the iPhone. It reads the last 7 days from Apple Health and opens beastmode://health?d=...
One line per value: kind, start, end, value, unit, with tabs between them. src/lib/health.ts reads them.
It holds no personal data, and the numbers go straight to the app, never over the internet.
"""

import plistlib
import sys
import uuid

DAYS = 7
# Label in the Find Health Samples list, and the kind the app knows.
# Grouped by day, Health gives its own total, so an iPhone and a watch are never counted twice.
# Empty days are filled with 0, because an empty result can stop a shortcut. The app skips zeros.
DAILY = [
    ("Steps", "steps"),
    ("Walking + Running Distance", "distance"),
    ("Active Calories", "energy"),
    ("Weight", "weight"),
]
# Sleep cannot be grouped. It goes last in its own link, so a week without sleep data cannot stop the rest.
SLEEP = [("Sleep", "sleep")]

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


def find(label, by_day):
    grouping = {"WFHKSampleFilteringGroupBy": "Day", "WFHKSampleFilteringFillMissing": True} if by_day else {}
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
        WFContentItemSortOrder="Oldest First",
        WFContentItemLimitEnabled=False,
        **grouping,
    )


def lines(label, kind, by_day):
    found = find(label, by_day)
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


def send(kinds, by_day):
    parts = []
    for label, kind in kinds:
        parts += [lines(label, kind, by_day), "\n"]
    body = add("gettext", WFTextActionText=text(*parts))
    encoded = add("urlencode", WFEncodeMode="Encode", WFInput=text(body))
    link = add("url", WFURLActionURL=text("beastmode://health?d=", encoded))
    add("openurl", WFInput=value(link))


def build():
    send(DAILY, by_day=True)
    send(SLEEP, by_day=False)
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
