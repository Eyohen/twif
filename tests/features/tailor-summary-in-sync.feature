Feature: My Tasks and My Log add up the same work for a tailor
  The summary cards on the two pages were worked out two ways: My Tasks in the browser
  and dating a finished job by the day it was finished, My Log from the server and
  dating it by the day it was handed over. A tailor could see 4 Completed on one page
  and a different number on the other. Both now read the same list.

  Scenario: Completed work for the year reads the same on both pages
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    And I am signed in as the Tailor
    When I read the Completed card on My Tasks for "This Year"
    And I read the Jobs Completed card on My Log for "Year"
    Then the two figures should be the same
    And that figure should include the order just finished

  Scenario: Work still in progress reads the same on both pages
    Given an approved order whose only department is the tailor's, which the tailor has started
    And I am signed in as the Tailor
    When I read the In Progress card on My Tasks for "All dates"
    And I read the In Progress card on My Log
    Then the two figures should be the same
    And that figure should include the order just started
