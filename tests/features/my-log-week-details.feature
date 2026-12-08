Feature: A tailor can open a weekly log to see the jobs finished in it
  Each week in My Log opens to the individual jobs behind its count, with the
  order, the department, when it was finished and what was recorded on it.

  Scenario: The tailor opens this week's log and sees the job finished in it
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    And I am signed in as the Tailor
    When I open the My Log page
    And I open the details of the first weekly log
    Then the week should list that job with its customer, invoice number and completion date
    And the job should show the department that was worked and the item

  Scenario: A week's log lists only the tailor's own jobs
    Given an approved order whose only department is the tailor's, which the tailor has started
    And the Production Manager confirms the order as ready
    And another tailor exists
    When the other tailor asks for this week's jobs
    Then that job should not be among them
    And the first tailor's own list should include it
    And the extra tailor is removed

  Scenario Outline: The <role> cannot read a tailor's weekly job log (only Owner, Admin and Production Manager can, for a tailor they name)
    Given I have the <role> signed in through the API
    When they ask for a tailor's weekly jobs
    Then the request should be refused as not allowed

    Examples:
      | role          |
      | Store Manager |
      | Accountant    |
