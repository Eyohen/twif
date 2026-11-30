Feature: The Accountant's Overview headers lead to the matching filtered page
  Each summary header is a shortcut to the records it counts.

  Scenario Outline: The "<header>" header opens Invoices on the "<tab>" filter
    Given I am signed in as the Accountant
    When I click the "<header>" header on the Overview
    Then I should be on the Accounts Invoices page
    And the "<tab>" filter should be selected

    Examples:
      | header                | tab                |
      | Awaiting Review       | Awaiting Review    |
      | Rejected / Flagged    | Rejected / Flagged |
      | Partial Payments      | Partial Paid       |
      | Total Invoiced        | All Invoices       |

  Scenario: Approved (This Month) opens the approved invoices of the current month
    Given I am signed in as the Accountant
    When I click the "Approved (This Month)" header on the Overview
    Then I should be on the Accounts Invoices page
    And the "Approved" filter should be selected
    And the list should say it is limited to the current month

  Scenario: The Approved (This Month) header counts only this month's approvals
    Given I am signed in as the Accountant
    Then the Approved This Month header should match the invoices approved this month

  Scenario: Inventory Alerts opens Inventory on the Low Stock tab
    Given I am signed in as the Accountant
    When I click the "Inventory Alerts" header on the Overview
    Then I should be on the Accounts Inventory page
    And the "Low Stock" inventory tab should be selected

  Scenario: The Invoices header is called Total Approved and keeps its figures
    Given I am signed in as the Accountant
    When I open the Invoices page
    Then there should be a "Total Approved" header and no "Approved Today" header
    And the Total Approved count should equal the Approved filter's count
