Feature: The delivery date comes from the order sheet
  An invoice no longer carries a due date of its own. The delivery date is the
  one chosen when the order sheet is made, and the Orders list and the invoice
  show that same date. The Orders list dates an order from the customer's first
  payment, not from the day the invoice was raised.

  Scenario: The new invoice form has no due date
    Given I am signed in as the Store Manager
    And I open the Invoices page
    When I start a new invoice
    Then the form should have an Invoice Date field
    And the form should have no Due Date field

  Scenario: Orders and the invoice show the order sheet's delivery date
    Given a part-paid invoice raised without any due date
    Then the invoice should have no delivery date yet
    When the order sheet is made with a delivery date ten days away
    Then the invoice should report that delivery date
    And the Orders page should show that delivery date for the order
    And the invoice should show that delivery date as its Delivery Date
    When the order sheet's delivery date is moved to twelve days away
    Then the invoice should report that delivery date
    And the invoice should show that delivery date as its Delivery Date

  Scenario: An order is dated from the customer's first payment
    Given an invoice raised with nothing paid
    Then the invoice should have no first payment date
    When the customer's first payment of 20000 is recorded as received three days ago
    And a further payment of 10000 is recorded as received today
    Then the invoice should report the first payment as three days ago
    And the Orders page should show that first payment date as the order's created date
