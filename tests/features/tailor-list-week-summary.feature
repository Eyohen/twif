Feature: Tailor List opens on this week and its figures agree with the list
  Finished counts the orders marked Ready, Still in hand counts the rest of what is
  listed, and each Ready order shows whether it was On Time or Delayed.

  Scenario Outline: The <role> sees <page> open on the weekly filter
    Given I am signed in as the <role>
    When I open the <page> page
    Then the Week filter should be the chosen one

    Examples:
      | role               | page                |
      | Owner              | Tailor List         |
      | Administrator      | Tailor List         |
      | Production Manager | Tailor List         |
      | Owner              | Tailor Performance  |
      | Administrator      | Tailor Performance  |
      | Production Manager | Tailor Performance  |

  Scenario: The summary counts match the statuses listed, with a lead-time status on Ready work
    Given the tailor has a task due tomorrow
    And the tailor starts it and marks their department ready
    And the Production Manager confirms that task's order as ready
    And the tailor has a task due tomorrow
    And the tailor starts it through the API
    And I am signed in as the Owner
    When I open the Tailor List page
    And I open Segun's log
    Then the Finished figure should equal the number of Ready orders listed
    And the Still in hand figure should equal the number of other orders listed
    And at least one order should be listed in progress
    And every Ready order should read On Time or Delayed and no other order should

  Scenario: Work the tailor has finished but the order is still in progress counts as still in hand
    Given the tailor has a task due tomorrow
    And the tailor starts it and marks their department ready
    And I am signed in as the Owner
    When I open the Tailor List page
    And I open Segun's log
    Then the Finished figure should equal the number of Ready orders listed
    And the Still in hand figure should equal the number of other orders listed
    And at least one order should be listed in progress
