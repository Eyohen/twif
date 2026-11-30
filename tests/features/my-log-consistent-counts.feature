Feature: Every completed-job count on My Log agrees for the week shown
  The Weekly Target banner, the Jobs Completed figure, the Jobs completed list
  and the Weekly Performance chart all read the same completed jobs.

  Scenario: Two jobs finished this week read as two everywhere
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    And a second approved order is finished the same way
    And I am signed in as the Tailor
    When I open the My Log page
    Then the Weekly Target banner, the Jobs Completed figure, the list and the Weekly Performance chart should all show the same count
    And that count should include both orders finished this week

  Scenario: A job scored later does not move to another week
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    And I am signed in as the Tailor
    When I open the My Log page
    And I note the Weekly Target count
    And the Production Manager scores the tailor for that finished order
    And I open the My Log page
    Then the Weekly Target banner, the Jobs Completed figure, the list and the Weekly Performance chart should all show the same count
