Feature: The Production Manager's Tailor Target tab
  Production sees every tailor's weekly target and how they are doing against
  it without going through the Owner or Admin.

  Scenario: The Production Manager has a Tailor Target tab
    Given I am signed in as the Production Manager
    When I open the Tailor Target page
    Then I should see the tailors' weekly targets
    And I should be able to step back to an earlier week

  # The Owner and the Admin used to find the targets only inside Tailor
  # Performance. They have the same tab the Production Manager has.
  Scenario Outline: The <role> has a Tailor Target tab of their own
    Given I am signed in as the <role>
    When I open the Tailor Target page
    Then I should see the tailors' weekly targets
    And I should be able to step back to an earlier week

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario Outline: Tailor Performance no longer carries the targets for the <role>
    Given I am signed in as the <role>
    When I open the Tailor Performance page
    Then I should not see the weekly targets on the page

    Examples:
      | role               |
      | Owner              |
      | Administrator      |
      | Production Manager |
