Feature: Date filters on the tailor's My Tasks page
  A tailor can look at their tasks through This Week, Last Week, This Month,
  This Year or a range of their own. A task falls in the range its due date is in.

  Background:
    Given a tailor has tasks due this week, last week, and in an earlier year
    And I am signed in as the Tailor

  Scenario: This Week shows only what is due this week
    When I open My Tasks and choose the "This Week" date filter
    Then I should see the task due this week
    And I should not see the task due last week
    And I should not see the task due in an earlier year

  Scenario: Last Week shows only what was due last week
    When I open My Tasks and choose the "Last Week" date filter
    Then I should see the task due last week
    And I should not see the task due this week
    And I should not see the task due in an earlier year

  Scenario: This Month and This Year leave out an earlier year
    When I open My Tasks and choose the "This Year" date filter
    Then I should see the task due this week
    And I should not see the task due in an earlier year
    When I choose the "This Month" date filter
    Then I should see the task due this week
    And I should not see the task due in an earlier year

  Scenario: A custom range shows only the tasks inside it
    When I open My Tasks and choose the "Custom Date Range" date filter
    And I set the range to the day the earlier-year task is due
    Then I should see the task due in an earlier year
    And I should not see the task due this week
    And I should not see the task due last week

  Scenario: All dates brings every task back
    When I open My Tasks and choose the "This Week" date filter
    And I choose the "All dates" date filter
    Then I should see the task due this week
    And I should see the task due last week
