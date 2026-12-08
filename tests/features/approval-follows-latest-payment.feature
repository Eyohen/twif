Feature: Approval follows the latest payment
  Every payment after the first goes to Accounts. While one is waiting, the invoice
  reads Pending Accounts for the Store Manager, Admin and Owner and Awaiting Review
  for the Accountant, and returns to Approved when Accounts approve that payment.

  Scenario Outline: A further payment from the <recorder> makes the invoice wait for Accounts, twice over
    Given an approved part-paid invoice
    When the <recorder> records a further 5000 on it
    Then the invoice should read "Pending Accounts" for the Store Manager, Administrator and Owner
    And the invoice should read "Awaiting Review" for the Accountant
    When the Accountant approves that payment
    Then the invoice should read "Approved" for the Store Manager, Administrator and Owner
    And the invoice should read "Approved" for the Accountant
    When the <recorder> records a further 5000 on it
    Then the invoice should read "Pending Accounts" for the Store Manager, Administrator and Owner
    And the invoice should read "Awaiting Review" for the Accountant
    When the Accountant approves that payment
    Then the invoice should read "Approved" for the Store Manager, Administrator and Owner

    Examples:
      | recorder      |
      | Store Manager |
      | Administrator |
      | Owner         |

  Scenario: A payment the Accountant records is already reviewed
    Given an approved part-paid invoice
    When the Accountant records a further 5000 on it
    Then the invoice should read "Approved" for the Store Manager, Administrator and Owner
