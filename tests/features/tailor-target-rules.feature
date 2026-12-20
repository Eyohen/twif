Feature: A tailor's target follows the day the work was allocated
  A piece counts for a tailor when that tailor marks their assigned work ready, not when the
  Production Manager confirms the order. It belongs to the Monday-to-Sunday week in which it
  was allocated to the tailor, however late it is finished: not the week the order was created,
  not the due week and not the week it was marked ready. The due date and the day it was marked
  ready only decide On Time or Delayed.

  Scenario: Only the tailor marking their work ready adds to the target
    Given an approved order whose only department is the tailor's, which the tailor has started and is due this week
    And this week's completed figure for the tailor is noted
    Then this week's figure should not have changed
    When the tailor finishes their work on it
    Then this week's figure should have gone up by 1
    When the Production Manager confirms the job ready
    Then this week's figure should have gone up by 1

  Scenario: Work allocated now stays in this week even when it was due last week, and is Delayed
    Given an approved order whose only department is the tailor's, which the tailor has started and is due last week
    And this week's completed figure for the tailor is noted
    And last week's completed figure for the tailor is noted
    When the tailor finishes their work on it
    Then this week's figure should have gone up by 1
    And last week's figure should not have changed
    And this week's jobs for the tailor should list it as Delayed, allocated today
    And last week's jobs for the tailor should not list it

  Scenario: Assigning records the day, and more pieces later are a batch of their own
    Given an approved order of 3 pieces whose only department is the tailor's, with 1 piece given to the tailor
    When Production gives the tailor all 3 pieces
    Then the tailor's pieces on it should be recorded as 2 batches of 1 and 2, each with the day it was given

  Scenario: A piece stays in the week it was allocated, whenever it is finished
    Given a piece given to the tailor on "2026-12-03", due on "2026-12-17" and marked ready on "2026-12-10"
    Then it should be counted in the week of "2026-12-03"
    And it should not be counted in the week of "2026-12-10"
    And it should not be counted in the week of "2026-12-17"
    And it should be On Time

  Scenario: Ready after the due date is Delayed, in the week it was allocated
    Given a piece given to the tailor on "2026-12-03", due on "2026-12-17" and marked ready on "2026-12-22"
    Then it should be counted in the week of "2026-12-03"
    And it should not be counted in the week of "2026-12-22"
    And it should be Delayed

  Scenario: The day the order was created plays no part
    Given an order created on "2026-11-20" with a piece given to the tailor on "2026-12-03", due on "2026-12-10" and marked ready on "2026-12-04"
    Then it should be counted in the week of "2026-12-03"
    And it should not be counted in the week of "2026-11-20"

  Scenario: Pieces given on different days count in the week of each
    Given a garment of 5 pieces with 3 given to the tailor on "2026-12-03" and 2 more on "2026-12-10", all marked ready on "2026-12-12"
    Then 3 pieces should be counted in the week of "2026-12-03"
    And 2 pieces should be counted in the week of "2026-12-10"

  Scenario: Work with no recorded allocation day is placed where it used to be
    Given a piece with no allocation day, due on "2026-12-10" and marked ready on "2026-12-15"
    Then it should be counted in the week of "2026-12-10"

  Scenario: The week's figure and the jobs listed add up
    Then the tailor's figure for this week should equal the pieces in this week's jobs
