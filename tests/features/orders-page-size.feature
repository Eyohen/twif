Feature: Orders and Order Sheets show up to 50 entries a page
  Owner, Admin and every Store Manager see 50 to a page rather than 10.

  Scenario Outline: The <role> sees a full page of up to 50 orders and order sheets
    Given I am signed in as the <role>
    When I open the Orders page with every order listed
    Then the page should list as many orders as exist up to 50
    When I open the Order Sheets page
    Then the page should list as many order sheets as exist up to 50

    Examples:
      | role          |
      | Store Manager |
      | Owner         |
      | Administrator |
