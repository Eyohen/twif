Feature: The Production Manager's Overview cards open the jobs they count
  Each card goes to the Production page with its filter applied, and the page shows
  exactly the jobs the card counted.

  Background:
    Given I am signed in as the Production Manager
    And I open the Overview page

  Scenario Outline: The <card> card opens Production with the matching filter and count
    When I click the <card> card on the Production Overview
    Then I should be on the Production page with <filter> applied
    And the Production list should hold the same number of jobs as the card showed

    Examples:
      | card        | filter                     |
      | Active jobs | the Active jobs filter     |
      | Unassigned  | the Ready to Assign filter |
      | Due in 7 days | the Due in 7 days filter |
      | Ready       | the Ready for Collection filter |

  Scenario: Due in 7 days counts In Progress work due in the next week, not all work in progress
    Given an order in progress due in 3 days
    And an order in progress due in 20 days
    When I open the Overview page
    Then the Due in 7 days card should include the first order and not the second
