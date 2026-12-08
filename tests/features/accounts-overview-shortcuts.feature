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
      | Total Revenue         | Fully / Partially Paid |

  Scenario: Approved opens the approved invoices for the period the Overview shows
    Given I am signed in as the Accountant
    When I click the "Approved" header on the Overview
    Then I should be on the Accounts Invoices page
    And the "Approved" filter should be selected
    And the invoice period should read "Today"
    And the Approved header count should equal the Approved filter's count

  Scenario: The Approved header is not labelled as this month's
    Given I am signed in as the Accountant
    Then the Overview should have an Approved header with no month in its name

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

  Scenario: Total Revenue lists only invoices that are fully or partially paid
    Given I am signed in as the Accountant
    When I click the "Total Revenue" header on the Overview
    Then I should be on the Accounts Invoices page
    And every invoice listed should be Fully Paid or Partial Paid
