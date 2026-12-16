Feature: Date filters on the Accountant's Invoices page
  The Accountant narrows the invoices to the ones created today, this week, this
  month, this year or in a range of their own, as Owner and Admin can.

  Background:
    Given an invoice was raised just now
    And I am signed in as the Accountant
    When I open the Invoices page

  Scenario: The filters on offer
    Then the date filters should be Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, All Time and Custom

  Scenario Outline: <filter> includes an invoice created now
    When I choose the "<filter>" date filter on Invoices
    Then the invoice raised just now should be listed

    Examples:
      | filter     |
      | Today      |
      | This Week  |
      | This Month |
      | This Year  |
      | All Time   |

  Scenario: A custom range in the past leaves the new invoice out, and the tab counts follow
    When I choose the "Custom" date filter on Invoices
    And I set the invoice range from "2020-01-01" to "2020-01-31"
    Then the invoice raised just now should not be listed
    And the All Invoices count should be zero

  Scenario: A custom range that covers today includes it
    When I choose the "Custom" date filter on Invoices
    And I set the invoice range to run from the start of this year to today
    Then the invoice raised just now should be listed
