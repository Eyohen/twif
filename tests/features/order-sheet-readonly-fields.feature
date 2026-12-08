Feature: Details taken from the invoice cannot be changed on the order sheet
  Customer name, store, item and number of pieces come from the invoice and are
  read-only; the fields the sheet exists to collect stay editable.

  Scenario Outline: The <role> cannot edit the invoice's details but can fill in the rest
    Given an invoice with two items is raised
    And I am signed in as the <role>
    When I start the order sheet for that invoice
    Then the customer name, store, item and number of pieces should be read-only
    And the delivery date should still be editable

    Examples:
      | role          |
      | Store Manager |
      | Owner         |
      | Administrator |
