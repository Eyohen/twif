Feature: A manual discount waits for an Owner or Admin to approve it
  A discount the Store Manager enters puts the invoice on Pending Approval: it is not
  emailed, any document drawn from it carries a PENDING APPROVAL watermark, and the
  Owner and Admin are told. They approve in two taps or reject with a note. Changing an
  approved discount sends it back.

  Scenario: A Store Manager's discount is flagged, not emailed, and the Owner and Admin are told
    When the Store Manager raises an invoice with a discount
    Then the invoice should be Pending Approval and not emailed
    And the Owner and Admin should be told "Discount approval required on" the customer's invoice
    And a document drawn from the invoice should carry the PENDING APPROVAL watermark

  Scenario: An invoice without a discount is not held
    When the Store Manager raises an invoice without a discount
    Then the invoice should have no discount approval
    And a document drawn from the invoice should not carry the watermark

  Scenario: An Owner's own discount is approved as they enter it
    When the Owner raises an invoice with a discount
    Then the invoice should read Approved with no watermark

  Scenario Outline: The <role> opens the pending invoice and approves it in two taps
    Given the Store Manager has raised an invoice with a discount
    And I am signed in as the <role>
    When I open that invoice from the Invoices page
    And I choose Approve discount
    Then the discount should not be decided until I confirm
    When I confirm the approval
    Then the invoice should be Approved by <name> and the watermark should be gone
    And the Store Manager should be told the discount was approved

    Examples:
      | role          | name  |
      | Owner         | Jenni |
      | Administrator | Jim   |

  Scenario: The Owner rejects a discount with a note and the invoice stays blocked
    Given the Store Manager has raised an invoice with a discount
    And I am signed in as the Owner
    When I open that invoice from the Invoices page
    And I choose Reject discount
    And I type the note "Too deep for this customer" and confirm
    Then the invoice should be Rejected with that note
    And the Store Manager should be told the discount was rejected with that note
    And a document drawn from the invoice should carry the PENDING APPROVAL watermark

  Scenario: Editing an approved discount sends it back for approval
    Given the Store Manager has raised an invoice with a discount
    And the Owner has approved the discount
    When the Store Manager changes the discount
    Then the invoice should be Pending Approval again
    And the Owner and Admin should be told "Discount approval required on" the customer's invoice

  Scenario: The Store Manager sees the pending discount but cannot decide it
    Given the Store Manager has raised an invoice with a discount
    And I am signed in as the Store Manager
    When I open that invoice from the Invoices page
    Then I should see the discount is waiting for approval with no approve or reject buttons

  Scenario Outline: The <role> cannot approve or reject a discount
    Given the Store Manager has raised an invoice with a discount
    Then the <role> should be refused when deciding the discount

    Examples:
      | role               |
      | Store Manager      |
      | Accountant         |
      | Production Manager |
      | Tailor             |

  Scenario: A pending invoice cannot be re-sent
    Given the Store Manager has raised an invoice with a discount
    Then re-sending the pending invoice should be refused

  Scenario: A total lower than the items allow cannot get round the approval
    When the Store Manager sends an invoice whose total is half its items with no discount typed
    Then the invoice should be refused for a total below its items

  Scenario: A decision made on a discount that has since changed is refused
    Given the Store Manager has raised an invoice with a discount
    And the Store Manager changes the discount
    Then the Owner deciding on the discount as it first was should be refused as changed

  Scenario: Accounts cannot approve payment while the discount waits for approval
    Given the Store Manager has raised an invoice with a discount
    Then the Accountant approving the invoice should be refused because of the discount
    And the Owner approving the invoice should be refused because of the discount
    And the Accountant approving a payment on it should be refused because of the discount
    And the invoice's discount status should be visible to the Accountant as awaiting approval

  Scenario: A rejected discount keeps payment approval blocked, and says so
    Given the Store Manager has raised an invoice with a discount
    And I am signed in as the Owner
    When I open that invoice from the Invoices page
    And I choose Reject discount
    And I type the note "Too deep for this customer" and confirm
    Then the Accountant approving the invoice should be refused because the discount was rejected

  Scenario: Once the discount is approved it no longer holds payment approval
    Given the Store Manager has raised an invoice with a discount
    And the Owner has approved the discount
    Then the Accountant approving the invoice should not be refused because of the discount

  Scenario: The Accountant sees why the approve buttons are off
    Given the Store Manager has raised a fully paid invoice with a discount
    And I am signed in as the Accountant
    When the Accountant opens that invoice to review it
    Then the review page should say Discount Awaiting Approval and the approve buttons should be off

  Scenario: The Owner's and Admin's phones are pushed when a discount needs approval
    When the Store Manager raises an invoice with a discount
    Then a push should go to a device of the Owner and of the Admin reading "Discount approval required on" the customer's invoice
    And tapping it should open that notification on their own Notifications page

  Scenario Outline: Once the <role> approves, the Store Manager can download and share the invoice
    Given the Store Manager has raised an invoice with a discount
    And the <role> has approved the discount
    Then a document drawn from the invoice for the Store Manager should not carry the watermark
    And the Store Manager should be able to email the invoice without it being held
    And I am signed in as the Store Manager
    When I open that invoice from the Invoices page
    Then I should see the discount is approved by <name> with no approve or reject buttons

    Examples:
      | role  | name  |
      | Owner         | Jenni |
      | Administrator | Jim   |

  Scenario Outline: The PENDING APPROVAL watermark is fully inside the page at <width> pixels wide
    When the Store Manager raises an invoice with a discount
    Then the watermark drawn on a <width> pixel wide page should be fully visible

    Examples:
      | width |
      | 760   |
      | 520   |
      | 390   |
