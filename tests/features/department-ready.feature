Feature: Each tailor marks their own department ready; the Production Manager confirms the order
  A tailor finishing their work records that department as ready, with the time
  it happened, and nothing else. The order as a whole becomes Ready only when
  the Production Manager confirms it, whatever the departments say.

  Scenario: A tailor marks only their own department ready
    Given an approved order with two departments, one of them the tailor's, which the tailor has started
    When the tailor marks their department ready from My Tasks
    Then only the tailor's department should be recorded as ready, with the time
    And the order should not be Ready

  Scenario: The Production Manager sees each department's own status
    Given an approved order with two departments, one of them the tailor's, which the tailor has started
    When the tailor marks their department ready from My Tasks
    And the Production Manager opens that job
    Then the tailor's department should read Ready on the job sheet
    And the other department should read Not ready yet on the job sheet
    And the order button should read "Mark Order as Ready"

  Scenario: Only the Production Manager's confirmation makes the order Ready
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the tailor marks their department ready from My Tasks
    And the Production Manager confirms the order as ready
    Then the order should be Ready
    And only the tailor's department should be recorded as ready, with the time

  Scenario: Every department being ready still does not make the order Ready
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the tailor marks their department ready from My Tasks
    Then only the tailor's department should be recorded as ready, with the time
    And the order should not be Ready

  Scenario: A save from an out-of-date copy cannot undo a ready department
    Given an approved order with two departments, one of them the tailor's, which the tailor has started
    When the tailor marks their department ready from My Tasks
    And the Production Manager saves the job from a copy loaded before that
    Then only the tailor's department should be recorded as ready, with the time

  Scenario: A tailor cannot mark a department ready on an order already confirmed
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the tailor marks their department ready from My Tasks
    And the Production Manager confirms the order as ready
    And the tailor tries to mark their department ready through the API
    Then the request should be refused as already confirmed
