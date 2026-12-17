Feature: An item's pieces can be shared among several tailors
  The Production Manager, Owner and Admin can give one item to several tailors,
  say how many pieces each is making, and give each a due date of their own. The
  pieces can never come to more than the item has, and there is no due date for
  the whole garment.

  Scenario Outline: The <role> splits 10 pairs of pants among three tailors
    Given an approved order for 10 pairs of pants in the tailor's department
    When the <role> assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 4      | 3           |
      | Second  | 3      | 5           |
      | Third   | 3      | 7           |
    Then the pants should be saved with those three tailors, pieces and due dates
    And all three tailors should be on the item

    Examples:
      | role               |
      | Production Manager |
      | Owner              |
      | Administrator      |

  Scenario: More pieces than the item has are refused
    Given an approved order for 10 pairs of pants in the tailor's department
    When the Production Manager assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 4      | 3           |
      | Second  | 4      | 5           |
      | Third   | 3      | 7           |
    Then the assignment should be refused saying the item has only 10 pieces
    And nothing should have been assigned

  Scenario: The same tailor cannot be listed twice
    Given an approved order for 10 pairs of pants in the tailor's department
    When the Production Manager assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 4      | 3           |
      | Segun   | 3      | 5           |
    Then the assignment should be refused
    And nothing should have been assigned

  Scenario: A single piece still goes to one tailor
    Given an approved order for 1 pairs of pants in the tailor's department
    When the Production Manager assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 1      | 3           |
    Then the pants should be saved with those three tailors, pieces and due dates

  Scenario: A single piece cannot be split between two tailors
    Given an approved order for 1 pairs of pants in the tailor's department
    When the Production Manager assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 1      | 3           |
      | Second  | 1      | 5           |
    Then the assignment should be refused
    And nothing should have been assigned

  Scenario Outline: The <role> cannot assign tailors
    Given an approved order for 10 pairs of pants in the tailor's department
    When the <role> assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 10     | 3           |
    Then the request should be refused as not allowed

    Examples:
      | role          |
      | Store Manager |
      | Tailor        |

  Scenario: Each tailor's finish and due date are their own
    Given an approved order for 10 pairs of pants in the tailor's department
    And the Production Manager assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 4      | -1          |
      | Second  | 6      | 5           |
    When the tailors start work
    And Segun marks their pieces ready
    Then the pants should not be ready as a department yet
    And Segun's finish should be recorded and not Second's
    When Second marks their pieces ready
    Then the pants department should now be ready
    And each tailor's finish time should be their own

  Scenario: The tailor sees their own pieces and their own On Time or Delayed
    Given an approved order for 10 pairs of pants in the tailor's department
    And the Production Manager assigns the pants as follows:
      | tailor  | pieces | due in days |
      | Segun   | 4      | -1          |
      | Second  | 6      | 5           |
    And the tailors start work
    And Segun marks their pieces ready
    And I am signed in as the Tailor
    When I open the My Tasks page
    Then the pants task should show "4 of 10 pieces assigned"
    And the pants task should read "Delayed"

  Scenario: The job sheet has no general due date and shows the total assigned
    Given an approved order for 10 pairs of pants in the tailor's department
    And I am signed in as the Production Manager
    When the Production Manager opens the pants job sheet
    Then there should be no due date for all departments
    When I add the seeded tailor with 4 pieces and a due date
    Then the total assigned should read "Total assigned: 4 of 10 pieces"
    When I give that tailor 11 pieces and try to save
    Then the sheet should say the item has only 10 pieces
    And nothing should have been assigned
    When I give that tailor 4 pieces and save
    Then the pants should be saved with the seeded tailor and 4 pieces

  Scenario: A tailor is credited with the pieces they made, not one per order
    Given an approved order for 7 pairs of pants in the tailor's department
    And the weekly completed counts are noted
    When the Production Manager assigns the pants as follows:
      | tailor | pieces | due in days |
      | Segun  | 2      | 4           |
      | Second | 5      | 5           |
    And the Production Manager marks the pants order ready
    Then the weekly completed counts should have risen by:
      | tailor | pieces |
      | Segun  | 2      |
      | Second | 5      |
    And Segun's week details should read 2 of 7 pieces for that order
    When I am signed in as the Tailor
    And I open the My Log page
    Then the week's pieces for that order should show on My Log

