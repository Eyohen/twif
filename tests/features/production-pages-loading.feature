Feature: The Production Manager's pages do not mistake loading for empty
  A list still on its way, or one that failed to come, used to read as an empty
  one — "No tailors on the staff list yet", "No active production jobs" — until
  the Production Manager moved pages and back.

  Scenario: The Tailor List says it is loading while the staff arrive
    Given the staff list is slow to arrive
    And I am signed in as the Production Manager
    When I go to the Tailor List page without waiting for it
    Then the page should say "Loading tailors…"
    And the page should not say "No tailors on the staff list yet"
    And the tailors should appear in time

  Scenario: A staff list that fails offers another try
    Given the staff list cannot be reached
    And I am signed in as the Production Manager
    When I go to the Tailor List page without waiting for it
    Then the page should offer to try again
    And the tailors should appear once the staff list can be reached and I try again

  Scenario: The Overview says it is loading while the production jobs arrive
    Given the production jobs are slow to arrive
    And I am signed in as the Production Manager
    Then the Production Priority Queue should say "Loading…"
    And the page should not say "No active production jobs"
    And the Production Priority Queue should then list jobs or say there are none
