Feature: A tailor given a garment in two departments is credited with the pieces in both
  Three kaftans split across two departments, 3 pieces in each, given in full to one tailor,
  are 6 pieces of that tailor's work.

  Scenario: The server counts 3 pieces in each of two departments as 6
    Then a tailor holding 3 pieces in each of two departments should be counted at 6 pieces
    And a tailor holding 3 pieces in one department only should still be counted at 3 pieces
    And two tailors sharing the pieces of one department should each be counted at their own share

  Scenario: The tailor's own page shows 6 pieces
    Given an order of 3 pieces in two departments, all given to one tailor in both
    When that tailor opens My Tasks
    Then their Your Pieces figure should read 6
    And the job sheet should say 6 pieces are assigned to them

  Scenario: A garment that only names its tailor still counts the pieces of each department they work in
    Then an older garment naming one tailor in two departments should be counted at 6 pieces for a tailor in both
    And the same older garment should be counted at 3 pieces when only one department is theirs

  Scenario Outline: Production and the Store Manager see 6 pieces, not 3, on an order split across two departments
    Given an order of 3 pieces in two departments, all given to one tailor in both
    When the <role> opens the <page> page
    Then the order should show 6 pieces

    Examples:
      | role               | page          |
      | Production Manager | Production    |
      | Store Manager      | Order Sheets  |

  Scenario: One tailor holding a garment in two departments is scored in each department on its own
    Given an order of 3 pieces in two departments, all given to one tailor in both
    And that tailor has finished the work and Production has marked it Ready
    When the Production Manager scores that tailor 9 in the first department
    Then the tailor should be scored 9 in the first department only
    And the tailor should still need scoring in the second department
    When the Owner scores that tailor 4 in the second department
    Then the tailor's scores should be 9 and 4, kept apart
    And scoring that tailor for a department they do not work in should be refused

  Scenario: An older order that only names its tailor is scored per department too
    Given an order of 3 pieces in two departments, all given to one tailor in both
    And the assignment is saved the older way, naming only the tailor
    And that tailor has finished the work and Production has marked it Ready
    When the Production Manager scores that tailor 8 in the first department
    And the Owner scores that tailor 3 in the second department
    Then the tailor's scores should be 8 and 3, kept apart

  Scenario Outline: The score field sits beside each department's tailor, under the due date
    Given an order of 3 pieces in two departments, all given to one tailor in both
    And that tailor has finished the work and Production has marked it Ready
    When the Production Manager scores that tailor 7 in the first department
    And the <role> opens that order's job sheet
    Then each department's tailor row should have its own score field under the due date
    And the first department's field should read 7 and the second should say not scored

    Examples:
      | role               |
      | Production Manager |
      | Owner              |
