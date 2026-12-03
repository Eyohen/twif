Feature: The tailor's due date is Production's own, apart from the delivery date
  Production can give a tailor any due date, before, on or after the customer's
  delivery date, and each department's tailor can have a date of their own.

  Scenario Outline: A due date <when> the delivery date is accepted and the delivery date is left alone
    Given an approved order with two departments, one of them the tailor's, which the tailor has started
    When the Production Manager sets the tailor's due date <offset> days from today
    Then the due date should be saved as asked
    And the customer's delivery date should be unchanged

    Examples:
      | when   | offset |
      | before | 5      |
      | on     | 14     |
      | after  | 40     |

  Scenario: Each department keeps a due date of its own
    Given an approved order with two departments, one of them the tailor's, which the tailor has started
    When the Production Manager gives the tailor's department 30 days and the other department 20 days
    Then both departments should keep their own dates
    When the Production Manager changes only the other department to 25 days
    Then the tailor's department should still be 30 days from today
    And the tailor should be shown a due date 30 days from today

  Scenario: The date field on the job sheet is not capped at the delivery date
    Given an approved order with two departments, one of them the tailor's, which the tailor has started
    And I am signed in as the Production Manager
    When the Production Manager opens that job sheet
    Then the tailor due date field should have no latest date

  Scenario: On time and late are judged against the tailor's due date, not the delivery date
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the Production Manager sets the tailor's due date -1 days from today
    And the tailor marks their department ready through the API
    And I am signed in as the Tailor
    And I open the My Tasks page
    Then the job should read "Delayed"

  Scenario: A due date after the delivery date reads On Time when met
    Given an approved order whose only department is the tailor's, which the tailor has started
    When the Production Manager sets the tailor's due date 40 days from today
    And the tailor marks their department ready through the API
    And I am signed in as the Tailor
    And I open the My Tasks page
    Then the job should read "On Time"
