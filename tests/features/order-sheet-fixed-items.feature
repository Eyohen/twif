Feature: A Store Manager cannot add items beyond the invoice's
  The order sheet starts from the invoice's own items. A Store Manager completes the
  details for those items and cannot add more or take any away; the Owner can.

  Scenario: The Store Manager's order sheet has no way to add or remove items
    Given an invoice with two items is raised
    And I am signed in as the Store Manager
    When I start the order sheet for that invoice
    Then the order sheet should list 2 items
    And there should be no Add more items button
    And there should be no Remove button on the items

  Scenario: The Owner can still add items to an order sheet
    Given an invoice with two items is raised
    And I am signed in as the Owner
    When I start the order sheet for that invoice
    Then the order sheet should list 2 items
    And there should be an Add more items button
