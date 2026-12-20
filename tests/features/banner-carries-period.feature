Feature: A banner opens its page on the period the Overview is showing
  Whatever date range is chosen on an Overview goes with the banner to the page it
  opens, together with that banner's own status filter.

  Scenario Outline: The Store Manager's "<banner>" banner keeps the <period> period
    Given I am signed in as the Store Manager
    When I choose the "<period>" period on the Store Manager Overview
    And I click the "<banner>" Store Manager banner
    Then I should land on the Store Manager <page> page
    And the "<period>" period should be selected on that page

    Examples:
      | banner               | page     | period     |
      | Orders               | orders   | Yesterday  |
      | Orders               | orders   | Today      |
      | Orders               | orders   | This Week  |
      | Orders               | orders   | This Month |
      | Orders               | orders   | Last Week  |
      | Orders               | orders   | Last Month |
      | Orders               | orders   | This Year  |
      | Awaiting Payment     | invoices | Yesterday  |
      | Awaiting Payment     | invoices | Today      |
      | Awaiting Payment     | invoices | This Week  |
      | Awaiting Payment     | invoices | This Month |
      | Awaiting Payment     | invoices | Last Week  |
      | Awaiting Payment     | invoices | Last Month |
      | Awaiting Payment     | invoices | This Year  |
      | Ready for Pickup     | orders   | Yesterday  |
      | Ready for Pickup     | orders   | Today      |
      | Ready for Pickup     | orders   | This Week  |
      | Ready for Pickup     | orders   | This Month |
      | Ready for Pickup     | orders   | Last Week  |
      | Ready for Pickup     | orders   | Last Month |
      | Ready for Pickup     | orders   | This Year  |
      | Invoices             | invoices | Yesterday  |
      | Invoices             | invoices | Today      |
      | Invoices             | invoices | This Week  |
      | Invoices             | invoices | This Month |
      | Invoices             | invoices | Last Week  |
      | Invoices             | invoices | Last Month |
      | Invoices             | invoices | This Year  |

  Scenario Outline: A custom range on the Store Manager Overview reaches the "<banner>" page unchanged
    Given I am signed in as the Store Manager
    When I choose the "Custom" period on the Store Manager Overview
    And I set the Store Manager Overview dates to 2026-11-01 and 2026-11-15
    And I click the "<banner>" Store Manager banner
    Then I should land on the Store Manager <page> page
    And the "Custom" period should be selected on that page
    And that page should show the dates 2026-11-01 and 2026-11-15

    Examples:
      | banner           | page     |
      | Orders           | orders   |
      | Awaiting Payment | invoices |
      | Ready for Pickup | orders   |
      | Invoices         | invoices |

  Scenario: The banner's own filter still applies alongside the period
    Given I am signed in as the Store Manager
    When I click the "Awaiting Payment" Store Manager banner
    Then I should land on the Store Manager invoices page
    And the "Awaiting Payment" invoice status tab should be on

  Scenario: The Owner's Total Orders keeps This Year as the same days
    Given I am signed in as the Owner
    When I choose "This Year" on the Overview
    And I click the "Total Orders" banner on the Overview
    Then I should land on the orders page
    And that page should show the dates this year starts and ends

  Scenario Outline: The <role>'s "<banner>" banner keeps the <period> period
    Given I am signed in as the <role>
    When I choose "<period>" on the Overview
    And I click the "<banner>" banner on the Overview
    Then I should land on the <page> page
    And the Orders period should be "<period>"

    Examples:
      | role          | banner            | page     | period     |
      | Owner         | Total Revenue     | invoices | Last Week  |
      | Owner         | Total Revenue     | invoices | This Year  |
      | Owner         | Total Invoice     | invoices | Yesterday  |
      | Owner         | Total Invoice     | invoices | Last Month |
      | Owner         | Total Orders      | orders   | Last Week  |
      | Owner         | Completed Jobs    | orders   | This Week  |
      | Owner         | Completed Jobs    | orders   | Last Month |
      | Owner         | Outstanding Payments | invoices | This Month |
      | Owner         | Outstanding Payments | invoices | Today      |
      | Administrator | Total Invoice     | invoices | This Year  |
      | Administrator | Completed Jobs    | orders   | Yesterday  |
      | Administrator | Total Revenue     | invoices | Last Week  |
      | Accountant    | Total Invoiced    | invoices | Last Week  |
      | Accountant    | Approved          | invoices | Last Month |
      | Accountant    | Awaiting Review   | invoices | This Year  |
      | Accountant    | Total Revenue     | invoices | Yesterday  |

  Scenario Outline: A custom range on the <role> Overview reaches the "<banner>" page unchanged
    Given I am signed in as the <role>
    When I choose "Custom" on the Overview
    And I set the Overview custom dates to 2026-11-01 and 2026-11-15
    And I click the "<banner>" banner on the Overview
    Then I should land on the <page> page
    And the Orders period should be "Custom"
    And that page should show the dates 2026-11-01 and 2026-11-15

    Examples:
      | role          | banner            | page     |
      | Owner         | Total Revenue     | invoices |
      | Owner         | Total Invoice     | invoices |
      | Owner         | Completed Jobs    | orders   |
      | Owner         | Outstanding Payments | invoices |
      | Administrator | Total Orders      | orders   |
      | Accountant    | Total Invoiced    | invoices |
      | Accountant    | Approved          | invoices |
