Feature: Orders approved without the payment asked for are listed and recorded
  The Owner or an Admin can send an order to production before it has been paid
  or reached the payment threshold. It must be listed in Orders and Order Sheets
  like any other approved order, dated by first payment, and the approval recorded.

  Scenario Outline: The <role> sees an order approved with no payment in both tabs
    Given an invoice with nothing paid on it has an order sheet
    And the Owner sends that order to production despite no payment
    And I am signed in as the <role>
    When I open the Orders page
    Then that order should be listed in Orders with no created date
    When I open the Order Sheets page
    Then that order should be listed in Order Sheets with no created date
    And the test order sheet is removed again

    Examples:
      | role          |
      | Store Manager |
      | Owner         |
      | Administrator |

  Scenario: The Created column is the first payment date, not the invoice date
    Given an invoice with 20000 paid on it has an order sheet
    And I am signed in as the Owner
    When I open the Orders page
    Then that order's created date should be the day of its first payment
    When I open the Order Sheets page
    Then that order sheet's created date should be the day of its first payment

  Scenario: The activity trail names who approved it and when
    Given an invoice with nothing paid on it has an order sheet
    And the Owner sends that order to production despite no payment
    And I am signed in as the Owner
    When I open that order's details
    Then its activity should say it was approved without meeting the payment requirement by the Owner with a date and time
    When the Accountant opens that invoice for the approval record
    Then the activity log should say it was approved for production without the payment requirement by the Owner
    And the test order sheet is removed again
