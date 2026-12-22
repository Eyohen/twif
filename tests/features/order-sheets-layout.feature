Feature: The Order Sheets list is readable at 100% zoom
  On an ordinary laptop screen the invoice number, store and created date broke
  a few letters to a line and the columns ran into each other.

  Scenario Outline: The <role> reads each order sheet row cleanly at <width> pixels
    Given I am signed in as the <role>
    And the window is <width> pixels wide
    When I open the Order Sheets page
    Then every Order Sheets column heading should sit on one line
    And every invoice number and created date should sit on one line
    And the Order Sheets columns should keep a readable width

    Examples:
      | role          | width |
      | Owner         | 1280  |
      | Owner         | 1440  |
      | Administrator | 1280  |
      | Administrator | 1440  |
      | Store Manager | 1280  |
      | Store Manager | 1440  |
