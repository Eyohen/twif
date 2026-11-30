Feature: Search the Tailor List by name
  The list narrows to matching tailors as the person types.

  Background:
    Given two tailors named Zebulon and Quillon exist

  Scenario Outline: The <role> searches the Tailor List
    Given I am signed in as the <role>
    When I open the Tailor List page
    And I type "Zebulon" in the tailor search
    Then only tailors named like Zebulon should be listed
    When I clear the tailor search
    Then both extra tailors should be listed again
    When I type "no such tailor anywhere" in the tailor search
    Then the list should say no tailor matches
    And the extra tailors are removed

    Examples:
      | role               |
      | Production Manager |
      | Owner              |
      | Administrator      |
