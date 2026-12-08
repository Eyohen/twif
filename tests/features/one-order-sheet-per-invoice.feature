Feature: One order sheet to an invoice
  Once an invoice has an order sheet it is no longer offered for a new one, and the
  server refuses a second even when the request does not come from the screen.

  Scenario: An invoice with an order sheet is no longer offered
    Given an invoice with two items is raised
    And I am signed in as the Store Manager
    When I open the order sheet picker page
    Then the invoice should be offered for an order sheet
    When the Store Manager raises an order sheet for that invoice
    And I open the order sheet picker page
    Then the invoice should not be offered for an order sheet

  Scenario: The server refuses a second order sheet for the same invoice
    Given an invoice with two items is raised
    When the Store Manager raises an order sheet for that invoice
    And the Store Manager raises another order sheet for the same invoice
    Then the second order sheet should be refused as already existing
    And the invoice should still hold the first order sheet
