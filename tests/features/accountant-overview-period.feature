Feature: The Accountant's Overview follows a date filter
  The same Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, Custom filter, opening
  on Today, drives the banners, the payment overview and the review queues.

  Scenario: The Overview filter is in order and opens on Today
    Given I am signed in as the Accountant
    Then the Overview period options should be Last Month, Last Week, Yesterday, Today, This Week, This Month, This Year, Custom in that order
    And Today should be the chosen Overview period

  Scenario Outline: The Overview banners match the Reports for <period>
    Given I am signed in as the Accountant
    When I choose the Accountant Overview period "<period>"
    Then the Accountant Overview banners should match the Reports for <period>

    Examples:
      | period     |
      | Yesterday  |
      | Today      |
      | This Week  |
      | This Month |
      | This Year  |

  Scenario: A custom range follows the dates chosen
    Given I am signed in as the Accountant
    When I choose the Accountant Overview period "Custom"
    And I set the Overview dates to January 2020
    Then the Accountant Overview banners should match the Reports for January 2020
    And the review queue should be empty for that period
