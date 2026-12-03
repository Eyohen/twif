Feature: On Time or Delayed, and the score, on each of a tailor's jobs
  A job in My Tasks says whether the tailor marked their department ready by the
  date Production gave them, and shows the score once the order is Ready and scored.

  Scenario: A department marked ready after its due date reads Delayed
    Given the tailor has a task due yesterday
    When the tailor starts it and marks their department ready
    And I am signed in as the Tailor
    And I open the My Tasks page
    Then that task should read "Delayed"

  Scenario: A department marked ready before its due date reads On Time
    Given the tailor has a task due tomorrow
    When the tailor starts it and marks their department ready
    And I am signed in as the Tailor
    And I open the My Tasks page
    Then that task should read "On Time"

  Scenario: The score appears once the order is Ready and has been scored
    Given the tailor has a task due tomorrow
    When the tailor starts it and marks their department ready
    And the Production Manager confirms that task's order as ready
    And I am signed in as the Tailor
    And I open the My Tasks page
    Then that task should read "Not scored yet"
    When the Production Manager scores the tailor 8 for that task
    And I open the My Tasks page
    Then that task should read "Score 8 / 10"

  Scenario: A task that is not finished shows neither
    Given the tailor has a task due tomorrow
    And I am signed in as the Tailor
    When I open the My Tasks page
    Then that task should not read "On Time"
    And that task should not read "Delayed"
    And that task should not read "Score"

  Scenario Outline: The status shows beside the Ready tag the moment the tailor marks the job ready
    Given the tailor has a task due <due>
    When the tailor starts it through the API
    And I am signed in as the Tailor
    And I open the My Tasks page
    Then that task should show no On Time or Delayed status
    When the tailor marks that task ready on the page
    Then the status beside that task's Ready tag should read "<status>" in <colour>

    Examples:
      | due       | status    | colour |
      | tomorrow  | On Time   | green  |
      | yesterday | Delayed   | red    |

  Scenario Outline: My Log shows the same status beside the completion date
    Given the tailor has a task due <due>
    When the tailor starts it and marks their department ready
    And the Production Manager confirms that task's order as ready
    And I am signed in as the Tailor
    And I open the My Log page
    Then the completed job should read "<status>" in <colour> beside its completion date

    Examples:
      | due       | status    | colour |
      | tomorrow  | On Time   | green  |
      | yesterday | Delayed   | red    |
