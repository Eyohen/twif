Feature: FN-039 Falling stock raises alerts and holds the orders that need the fabric
  When a fabric falls to its stock threshold the Inventory Manager, Admin and Owner are told,
  and when it runs out Production is told as well. Orders still waiting on that fabric are held
  while it is short, and let go again when stock is back.

  Background:
    Given an order needs 8 yards of a fabric that has 10 yards and a stock threshold of 5

  Scenario: Stock that is enough holds nothing
    Then the order should not be held for fabric

  Scenario: Stock falling to the threshold alerts Inventory, Admin and Owner and holds the order
    When 6 yards are deducted and the Owner approves it
    Then the Inventory Manager, Admin and Owner should each have a low-stock alert for that fabric
    And the Production Manager should not have a stock-out alert for it
    And the order should be held for fabric, saying 8 yards are needed and 4 are in stock

  Scenario: Stock running out alerts everyone including Production
    When 10 yards are deducted and the Owner approves it
    Then the Inventory Manager, Admin and Owner should each have a stock-out alert for that fabric
    And the Production Manager should have a stock-out alert for it
    And the order should be held for fabric, saying 8 yards are needed and 0 are in stock

  Scenario: The alert is not repeated while stock stays low
    When 6 yards are deducted and the Owner approves it
    And 1 yards are deducted and the Owner approves it
    Then the Owner should have exactly 1 low-stock alert for that fabric

  Scenario: Stock coming back lets the order go
    When 6 yards are deducted and the Owner approves it
    And 10 yards are added and the Owner approves it
    Then the order should not be held for fabric

  Scenario: A held order cannot be sent to production until the fabric is back
    When 6 yards are deducted and the Owner approves it
    Then the Production Manager should be refused when starting that order
    When 10 yards are added and the Owner approves it
    Then the Production Manager should be able to start that order

  Scenario: The held order is listed as held in Production
    When 6 yards are deducted and the Owner approves it
    And the Owner opens the held order in Production
    Then that order should be listed as held for fabric
