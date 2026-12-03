Feature: Owner, Admin and the Production Manager see the same production jobs
  The production board used to be built from the latest hundred invoices, ranked
  differently for each role, so the three roles saw different jobs and counts and
  any older job dropped off. It is built from every order with an order sheet now.

  Scenario: The three roles are given the same complete list of production jobs
    When the Production Manager, Owner and Administrator each ask for the production jobs
    Then all three should be given exactly the same orders
    And that list should hold every order that has an order sheet, not only the latest hundred
    And every order in it should have an order sheet

  Scenario: An older order with an order sheet is found by all three roles
    When the Production Manager, Owner and Administrator each ask for the production jobs
    Then the oldest order in the list should be among the orders each of them is given

  Scenario: The Production page shows the same counts for all three roles
    When the Production Manager, Owner and Administrator each open the Production page
    Then every status count should be the same for all three
