Feature: The Owner's and Admin's Reports use the Overview's date filter
  The filter offers Yesterday, Today, This Week, This Month, This Year and Custom,
  opens on Today, and every figure on the page follows it.

  Scenario Outline: The <role> Reports offer the periods in order and open on Today
    Given I am signed in as the <role>
    When I open the Reports page
    Then the report period options should be Yesterday, Today, This Week, Last Week, This Month, Last Month, This Year, Custom in that order
    And Today should be the chosen report period

    Examples:
      | role          |
      | Owner         |
      | Administrator |
      | Accountant    |

  Scenario Outline: The <role> Reports follow the period chosen
    Given I am signed in as the <role>
    When I open the Reports page
    And I choose the report period "<period>"
    Then every figure on the Reports page should match the server for <period>

    Examples:
      | role          | period     |
      | Owner         | Yesterday  |
      | Owner         | This Week  |
      | Owner         | Last Week  |
      | Owner         | Last Month |
      | Owner         | This Month |
      | Owner         | This Year  |
      | Administrator | This Month |
      | Administrator | This Year  |
      | Accountant    | Yesterday  |
      | Accountant    | This Year  |

  Scenario: A custom range follows the dates chosen
    Given I am signed in as the Owner
    When I open the Reports page
    And I choose the report period "Custom"
    And I set the report dates to January 2020
    Then every figure on the Reports page should match the server for January 2020
