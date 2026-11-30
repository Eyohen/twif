Feature: The Production Manager's sidebar
  The main tabs stay put, with no scrollbar of their own. The Shortcuts below
  them fold away and scroll on their own where there is not room.

  Scenario: The main tabs are static and the shortcuts collapse
    Given I am signed in as the Production Manager
    Then every main tab should be visible without scrolling the tab list
    When I collapse the Shortcuts
    Then the shortcuts should be hidden and every main tab still visible
    When I expand the Shortcuts
    Then the shortcuts should be listed again

  Scenario: The Production Notes shortcut is gone
    Given I am signed in as the Production Manager
    Then the Production Notes shortcut should not exist

  Scenario: Active Jobs opens the Production board on In Progress
    Given I am signed in as the Production Manager
    When I click the "Active Jobs" shortcut
    Then the Production board should be filtered to "In Progress"
    And every job listed should be "In Progress"

  Scenario: Assign Tailor opens the Production board on Ready to Assign
    Given I am signed in as the Production Manager
    When I click the "Assign Tailor" shortcut
    Then the Production board should be filtered to "Ready to Assign"
    And every job listed should be "Ready to Assign"

  Scenario: Fabric Allocation opens the Production board on Awaiting Fabrics Allocation
    Given I am signed in as the Production Manager
    When I click the "Fabric Allocation" shortcut
    Then the Production board should be filtered to "Awaiting Fabrics Allocation"
    And no finished job should be listed

  Scenario: The shortcuts change the filter when the board is already open
    Given I am signed in as the Production Manager
    When I click the "Active Jobs" shortcut
    And I click the "Assign Tailor" shortcut
    Then the Production board should be filtered to "Ready to Assign"
    When I click the "Fabric Allocation" shortcut
    Then the Production board should be filtered to "Awaiting Fabrics Allocation"
