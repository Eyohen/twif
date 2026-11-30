Feature: Tailors without a target sit at the bottom of the Tailor Target list
  Whoever looks at the list sees the tailors who have a target first, so the
  ones still needing a target are together at the end.

  Scenario Outline: The <role> sees tailors with a target before tailors without one
    Given one tailor with a weekly target and one without, the one without being first alphabetically
    And I am signed in as the <role>
    When I open the Tailor Target page
    Then the tailor with a target should be listed above the tailor without one
    And no tailor with a target should appear below a tailor without one
    And the extra tailors are removed

    Examples:
      | role               |
      | Production Manager |
      | Owner              |
      | Administrator      |
