Feature: The Owner's Overview filter order and clickable banners
  Yesterday comes first and Today is still what the Overview opens on. Each of the
  seven banners opens the page behind its figure with the matching filter chosen.

  Scenario: The Overview filter is in the requested order and opens on Today
    Given I am signed in as the Owner
    Then the Overview period options should be Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, Custom in that order
    And Today should be the chosen Overview period

  Scenario Outline: The <banner> banner opens <page> with the right filter
    Given I am signed in as the Owner
    When I click the "<banner>" banner on the Overview
    Then I should land on the <page> page
    And <check>

    Examples:
      | banner               | page      | check                                                                      |
      | Total Revenue        | invoices  | the "Fully Paid" and "Partial Paid" filters should both be selected       |
      | Total Invoice        | invoices  | the "All" choice should be selected                                        |
      | Outstanding Payments | invoices  | the "Awaiting Payment" choice should be selected                           |
      | Total Orders         | orders    | the "Orders" choice should be selected                                     |
      | Completed Jobs       | orders    | the "Ready for Collection" choice should be selected                       |
      | Active Customers     | customers | the "All Customers" choice should be selected                              |

  Scenario: Low Stock Items opens the Inventory page on low and out-of-stock items
    Given I am signed in as the Owner
    When I click the "Low Stock Items" banner on the Overview
    Then I should land on the inventory page
    And the stock status filter should read "Low / Out of Stock"

  Scenario: Total Orders opens the Orders page on the period the Overview is showing
    Given I am signed in as the Owner
    When I choose "This Month" on the Overview
    And I click the "Total Orders" banner on the Overview
    Then I should land on the orders page
    And the Orders period should be "This Month"

  Scenario: The Admin's Overview is the Owner's, with the same seven banners
    Given I am signed in as the Administrator
    Then the Admin Overview should have the same sections as the Owner Overview
    And the Overview period options should be Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, Custom in that order
    And Today should be the chosen Overview period

  Scenario Outline: The Admin's <banner> banner opens <page> with the right filter
    Given I am signed in as the Administrator
    When I click the "<banner>" banner on the Overview
    Then I should land on the <page> page
    And <check>

    Examples:
      | banner               | page      | check                                                                      |
      | Total Revenue        | invoices  | the "Fully Paid" and "Partial Paid" filters should both be selected       |
      | Total Invoice        | invoices  | the "All" choice should be selected                                        |
      | Outstanding Payments | invoices  | the "Awaiting Payment" choice should be selected                           |
      | Total Orders         | orders    | the "Orders" choice should be selected                                     |
      | Completed Jobs       | orders    | the "Ready for Collection" choice should be selected                       |
      | Active Customers     | customers | the "All Customers" choice should be selected                              |
      | Low Stock Items      | inventory | the stock status filter should read "Low / Out of Stock"                   |
