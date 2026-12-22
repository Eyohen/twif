Feature: The Inventory Approvals list is tidy and aligned
  Headings, dates, names and statuses were broken mid-word and the rows did not line up.

  Scenario Outline: The <role> reads the edit requests cleanly at <width> pixels
    Given the Inventory Manager has sent an addition of 10 yards and a deduction of 2 yards for different items
    And I am signed in as the <role>
    And the window is <width> pixels wide
    When I open the Inventory approvals
    Then every approvals column heading should sit on one line
    And every name, status, date and action should sit on one line
    And each row should have its cells lined up on the same centre line

    Examples:
      | role          | width |
      | Owner         | 1280  |
      | Owner         | 1440  |
      | Administrator | 1280  |
      | Administrator | 1440  |
