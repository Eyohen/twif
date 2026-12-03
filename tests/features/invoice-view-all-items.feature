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

  Scenario: The items fit the screen and end in a Total row
    Given an invoice with three different items
    When the Store Manager views that invoice
    Then the items should total 190000
    And the items should fit the screen without scrolling sideways

  Scenario: The items still fit on a phone
    Given an invoice with three different items
    And the screen is as narrow as a phone
    When the Store Manager views that invoice
    Then the items should total 190000
    And the items should fit the screen without scrolling sideways
