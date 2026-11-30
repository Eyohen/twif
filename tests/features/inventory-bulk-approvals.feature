Feature: Approve or reject several inventory requests at once, with a confirmation
  Owner and Admin can tick the requests still awaiting a decision and approve or
  reject them together. Every decision, single or bulk, asks for confirmation.

  Scenario Outline: The <role> processes pending requests in bulk
    Given three inventory edit requests are waiting and one other has already been approved
    And I am signed in as the <role>
    When I open Inventory Approvals
    Then no request should have a checkbox yet
    When I tick Select Multiple
    Then only the three waiting requests should have checkboxes
    When I select the first two waiting requests
    Then Approve Selected and Reject Selected should be offered beside Select Multiple
    When I click Approve Selected
    Then a confirmation should say it is approving 2 requests
    When I cancel the confirmation
    Then all three requests should still be waiting
    When I click Reject Selected
    Then a confirmation should say it is rejecting 2 requests
    When I confirm the decision
    Then only the two selected requests should have been rejected
    And the third request should still be waiting

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario: A single approval or rejection asks for confirmation first
    Given three inventory edit requests are waiting and one other has already been approved
    And I am signed in as the Owner
    When I open Inventory Approvals
    And I click Approve on the third request
    Then a confirmation should ask whether to approve this request
    When I cancel the confirmation
    Then all three requests should still be waiting
    When I click Approve on the third request
    And I confirm the decision
    Then the third request should have been approved
