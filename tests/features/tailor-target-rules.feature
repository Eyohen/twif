Feature: A tailor's target follows the tailor's own finish
  A piece counts for a tailor when that tailor marks their assigned work ready, not when
  the Production Manager confirms the order. It stays in the week of the date the tailor
  was given to finish it, and the day it was marked ready decides On Time or Delayed.

  Scenario: Only the tailor marking their work ready adds to the target
    Given an approved order whose only department is the tailor's, which the tailor has started and is due this week
    And this week's completed figure for the tailor is noted
    Then this week's figure should not have changed
    When the tailor finishes their work on it
    Then this week's figure should have gone up by 1
    When the Production Manager confirms the job ready
    Then this week's figure should have gone up by 1

  Scenario: A job finished late stays in the week it was due
    Given an approved order whose only department is the tailor's, which the tailor has started and is due last week
    And this week's completed figure for the tailor is noted
    And last week's completed figure for the tailor is noted
    When the tailor finishes their work on it
    Then last week's figure should have gone up by 1
    And this week's figure should not have changed
    And last week's jobs for the tailor should list it as finished after its due date
    And this week's jobs for the tailor should not list it
