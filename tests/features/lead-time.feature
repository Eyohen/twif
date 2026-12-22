Feature: Store Manager lead time, On Time or Delayed
  An order marked Ready is On Time when that happens on or before the delivery
  date the Store Manager chose, and Delayed when after it. It shows on the Orders
  tab, per store on the Owner and Admin Reports, and on each Store Manager's
  Overview for their own store only. It never uses the tailor's due date.

  Scenario Outline: An order marked ready reads <status> when the delivery date is <when>
    Given an order with a delivery date <when> that Production has marked ready
    And I am signed in as the Store Manager
    When I open the Orders page
    Then that order should read "<status>" in <colour> under Marked Ready

    Examples:
      | when      | status  | colour |
      | tomorrow  | On Time | green  |
      | today     | On Time | green  |
      | yesterday | Delayed | red    |

  Scenario: An order that is not ready shows no lead-time status
    Given an order with a delivery date tomorrow that is not marked ready yet
    And I am signed in as the Store Manager
    When I open the Orders page
    Then that order should show no lead-time status

  Scenario: The tailor's due date does not change the Store Manager's lead time
    Given an order with a delivery date tomorrow and a tailor due date yesterday that Production has marked ready
    And I am signed in as the Store Manager
    When I open the Orders page
    Then that order should read "On Time" in green under Marked Ready

  Scenario: The status is saved against the order
    Given an order with a delivery date yesterday that Production has marked ready
    Then the order should have its lead-time status saved as "Delayed"

  Scenario Outline: The <role> sees each store's percentages that add up on the Reports
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the <role>
    When I open the Reports page
    And I set the report dates from the start of this month to today
    And I look at the store lead-time performance
    Then the Lekki row should match the stores' figures from the server
    And the on-time and delayed percentages should add up to 100 for stores with orders

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario: A Store Manager's Overview has a Lead-Time Performance section
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the Store Manager
    Then the Overview should show the Lead-Time Performance for their own store

  Scenario: A Store Manager of one store gets that store's figures and no other
    Given an order with a delivery date yesterday that Production has marked ready
    When a Store Manager of the Lekki store asks for the lead-time statistics
    Then only the Lekki store should be in the answer
    And its figures should match the Owner's figures for Lekki

  Scenario Outline: The <role> cannot use the lead-time statistics
    When the <role> asks for the lead-time statistics
    Then the request should be refused as not allowed

    Examples:
      | role               |
      | Accountant         |
      | Tailor             |

  Scenario: The Store Manager's lead-time section follows the Overview's own period filter
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the Store Manager
    Then the Overview should show the Lead-Time Performance for their own store
    And the lead-time section has no filter of its own on the Overview
    When I choose the "Today" period on the Store Manager Overview
    Then the lead-time figures should match the server for the page period "Today" and count at least one delayed order
    When I choose the "Yesterday" period on the Store Manager Overview
    Then the lead-time figures should match the server for the page period "Yesterday"
    When I choose the "This Year" period on the Store Manager Overview
    Then the lead-time figures should match the server for the page period "This Year"

  Scenario Outline: The <role>'s Reports show each store's lead time for the dates chosen on the page
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the <role>
    When I open the Reports page
    Then there should be a Store Manager Lead-Time Performance section with no filter of its own
    When I set the report dates to January 2020
    Then every store should show no orders ready
    When I set the report dates from the start of this month to today
    Then the Lekki row should match the stores' figures from the server

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario: The Production Manager's Overview shows Lead-Time Performance for every store
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the Production Manager
    Then the Overview should show the Lead-Time Performance for all stores
    When I choose a custom lead-time range in January 2020
    Then the lead-time figures should show no orders and no percentages
    When I choose all time for the lead-time figures
    Then the lead-time figures should match the server for all time

  Scenario: The Production Manager's own filter offers the standard periods
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the Production Manager
    Then the Overview should show the Lead-Time Performance for all stores
    And the lead-time filter should offer Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, All Time and Custom
    When I pick the lead-time period "Today"
    Then the lead-time figures should match the server for that range and count at least one delayed order
    When I pick the lead-time period "Yesterday"
    Then the lead-time figures should match the server for that range
    When I pick the lead-time period "This Year"
    Then the lead-time figures should match the server for that range

  Scenario: The Production Manager's lead-time statistics are the same as the Owner's
    Given an order with a delivery date yesterday that Production has marked ready
    Then the Production Manager's lead-time figures should equal the Owner's
