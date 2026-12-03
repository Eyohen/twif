Feature: Bank transfers are counted and filtered on the Payments page
  Invoices save the method as "Transfer", and the Payments page looked for "Bank
  Transfer", so transfers counted as zero and the filter found nothing.

  Scenario Outline: Bank transfers show in the banner, the breakdown and the filter for the <role>
    Given an invoice is raised and paid by bank transfer
    And I am signed in as the <role>
    When I open the Payments page
    Then the Bank Transfers banner should count at least one payment
    And the Breakdown by method should show Bank Transfer with at least one payment
    When I filter the payments by "Bank Transfer"
    Then that invoice should be listed
    And every listed payment should read Bank Transfer

    Examples:
      | role          |
      | Accountant    |
      | Owner         |
      | Administrator |
