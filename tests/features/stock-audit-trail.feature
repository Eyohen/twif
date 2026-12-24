Feature: FN-038 Stock balances update correctly and every change is logged with its reason, person and time
  The Inventory Manager adds stock, adjusts it and records fabric usage. Each change moves
  the balance by exactly its amount, and each is written to the item's stock ledger with
  what happened, the reason, who did it (and who approved it) and when.

  Scenario: Adding stock, adjusting it and using it are all in the ledger and the balance is right
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the Inventory Manager asks to add 10 yards at Lekki for "Delivery from the supplier"
    And the Owner approves that request
    And the Inventory Manager asks to deduct 2 yards at Lekki for "Damaged end of the roll"
    And the Admin approves that request
    Then the fabric balance should be 24 yards
    And the stock ledger should read, oldest first
      | what       | change | balance after | by     | approved by |
      | opening    | 20     | 20            | Kemi   |             |
      | usage      | -4     | 16            | Kemi   |             |
      | adjustment | 10     | 26            | Kemi   | Jenni       |
      | adjustment | -2     | 24            | Kemi   | Jim         |
    And every ledger entry should have a reason and a time
    And the adjustments should carry the reasons given
    And the ledger should say which order the fabric was used on

  Scenario: A rejected request changes nothing and leaves no ledger entry
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the Inventory Manager asks to add 10 yards at Lekki for "Delivery from the supplier"
    And the Owner rejects that request
    Then the fabric balance should be 16 yards
    And the stock ledger should have 2 entries

  Scenario: Taking released fabric back is logged as a return
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the Owner takes the released fabric back
    Then the fabric balance should be 20 yards
    And the newest ledger entry should be a return of 4 by Jenni

  Scenario Outline: The <role> cannot read an item's stock ledger
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the <role> asks for that item's stock ledger
    Then the ledger request should be refused as not allowed

    Examples:
      | role               |
      | Tailor             |
      | Store Manager      |
      | Production Manager |

  Scenario: The item's page shows the ledger
    Given the Inventory Manager has allocated 4 yards of one fabric to an order
    When the Inventory Manager asks to add 10 yards at Lekki for "Delivery from the supplier"
    And the Owner approves that request
    And I am signed in as the Owner
    And I open that item's page
    Then the page should list each ledger entry with its reason, person and time
