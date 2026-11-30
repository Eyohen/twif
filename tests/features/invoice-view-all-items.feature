Feature: The invoice view shows the whole order
  Opening an invoice lists every item on it, not only the first, for the Store
  Manager, the Owner and the Administrator alike.

  Scenario Outline: The <role> sees every item when viewing an invoice
    Given an invoice with three different items
    When the <role> views that invoice
    Then all three items should be listed on it
    And the header should name every item and count all the pieces

    Examples:
      | role          |
      | Store Manager |
      | Owner         |
      | Administrator |
