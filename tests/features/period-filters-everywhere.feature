Feature: Every date filter offers Last Month and Last Week, and opens on Today
  The order is Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year,
  Custom (with All Time before Custom on the lists that can show everything).

  Scenario Outline: The <role>'s <page> filter has the full set in order and opens on Today
    Given I am signed in as the <role>
    When I open the <page> page
    Then the time filter should offer Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year and Custom in that order
    And Today should be chosen in the time filter

    Examples:
      | role          | page      |
      | Store Manager | Overview  |
      | Store Manager | Orders    |
      | Store Manager | Invoices  |
      | Owner         | Invoices  |
      | Administrator | Invoices  |
      | Accountant    | Invoices  |
