Feature: A new invoice never takes over another customer's invoice number
  Invoice numbers are random, so a new one can land on a number already in use.
  Saving over it used to replace the older invoice's record.

  Scenario: A second customer arriving with a number already in use gets a number of their own
    Given an invoice has been saved for a customer under a chosen number
    When a different customer's invoice is sent under that same number
    Then the first customer's invoice should be untouched
    And the second customer's invoice should be saved under a different number

  Scenario: The same customer's invoice sent again under its number is a re-send
    Given an invoice has been saved for a customer under a chosen number
    When the same customer's invoice is sent again under that number
    Then there should still be one invoice under that number
