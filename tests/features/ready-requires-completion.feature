Feature: A job is Ready only when all of it is made
  Every piece has to be given to a tailor and every tailor has to have finished
  before a job can be marked Ready. After that the Production Manager cannot change it.

  Scenario: Unassigned pieces and unfinished work block Ready
    Given a started order for 3 pieces with 1 given to the tailor
    Then marking it Ready should be refused because "1 of 3 pieces assigned"
    And the Production page should not let it be marked Ready, saying "1 of 3 pieces assigned"
    When all 3 pieces are given to the tailor
    Then marking it Ready should be refused because "not marked their work ready"
    When the tailor finishes their work on it
    And the Production Manager is given one piece fewer and then all 3 again
    Then marking it Ready should be refused because "not marked their work ready"
    When the tailor finishes their work on it
    Then the Production Manager should be able to mark it Ready on the Production page

  Scenario: A Ready job is closed to the Production Manager
    Given a started order for 3 pieces with 1 given to the tailor
    When all 3 pieces are given to the tailor
    And the tailor finishes their work on it
    Then marking it Ready should succeed
    And the Production Manager should be refused when changing its assignments
    And the Production Manager should be refused when changing its details
    And the tailor should be refused when setting it back In Progress
    And the Production page should show its assignments locked
    And an Owner should still be able to correct its assignments

  Scenario: Fabric on a Ready job is locked for the Production Manager and open to an Owner
    Given a started order for 3 pieces with 1 given to the tailor
    When all 3 pieces are given to the tailor
    And the tailor finishes their work on it
    Then marking it Ready should succeed
    And the Production Manager should be refused when changing its fabric
    And an Owner should not be refused when changing its fabric
