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
      | Awaiting Payment     | invoices | Yesterday  |
      | Awaiting Payment     | invoices | Today      |
      | Awaiting Payment     | invoices | This Week  |
      | Awaiting Payment     | invoices | This Month |
      | Ready for Pickup     | orders   | Yesterday  |
      | Ready for Pickup     | orders   | Today      |
      | Ready for Pickup     | orders   | This Week  |
      | Ready for Pickup     | orders   | This Month |
      | Invoices             | invoices | Yesterday  |
      | Invoices             | invoices | Today      |
      | Invoices             | invoices | This Week  |
      | Invoices             | invoices | This Month |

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
