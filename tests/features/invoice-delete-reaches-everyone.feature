Feature: An invoice the Owner deletes disappears for everyone
  The record is removed on the server; another person who is already looking at
  the list sees it go without having to change page.

  Scenario: The Store Manager, sitting on Invoices, sees an invoice the Owner deletes
    Given the page clock is under the test's control
    And an unpaid invoice exists that nobody has approved
    And I am signed in as the Store Manager
    And I open the Invoices page
    And the invoice is listed for me
    When the Owner deletes that invoice
    Then the invoice should leave my list without my doing anything
