Feature: The Payments page is readable at 100% zoom
  On an ordinary laptop screen the payment records were squeezed beside a side
  panel: headings broke in the middle of a word, figures wrapped, and the View
  button ran off the edge of the table.

  Scenario Outline: The <role> reads the payment records on one line each at 1280 pixels
    Given I am signed in as the <role>
    And the window is 1280 pixels wide
    When I open the Payments page
    Then every payment column heading should sit on one line
    And every amount in the payment records should sit on one line
    And the View button on each payment should be fully inside the table
    And the screen should not scroll sideways

    Examples:
      | role          |
      | Accountant    |
      | Owner         |
      | Administrator |
