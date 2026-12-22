Feature: Store Manager Lead-Time Performance follows the Reports date filter
  The section has no date filter of its own. Choosing a period at the top of the
  Reports page changes its figures to that period.

  Scenario Outline: The <role>'s lead-time section follows the <period> choice
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the <role>
    When I open the Reports page
    And I choose the report period "<period>"
    Then the lead-time section should have no filter of its own
    And the lead-time stores should match the server for <period>

    Examples:
      | role          | period     |
      | Owner         | Today      |
      | Owner         | Yesterday  |
      | Owner         | This Week  |
      | Owner         | This Year  |
      | Administrator | Yesterday  |
      | Administrator | This Month |

  Scenario Outline: The <role>'s lead-time section follows a Custom range
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the <role>
    When I open the Reports page
    And I choose the report period "Custom"
    And I set the report dates to January 2020
    Then the lead-time section should have no filter of its own
    And the lead-time stores should match the server for January 2020

    Examples:
      | role          |
      | Owner         |
      | Administrator |

  Scenario Outline: The <role> can see which period the lead-time section is showing
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the <role>
    When I open the Reports page
    And I choose the report period "<period>"
    Then the lead-time heading should name the <period> dates

    Examples:
      | role          | period     |
      | Owner         | Today      |
      | Owner         | Yesterday  |
      | Owner         | This Week  |
      | Owner         | This Month |
      | Owner         | This Year  |
      | Administrator | Today      |
      | Administrator | Last Month |

  Scenario Outline: The <role>'s lead-time figures change when the period changes
    Given an order with a delivery date yesterday that Production has marked ready
    And I am signed in as the <role>
    When I open the Reports page
    And I choose the report period "Today"
    Then the lead-time section should count at least one delayed order
    When I choose the report period "Custom"
    And I set the report dates to January 2020
    Then the lead-time section should count no orders at all

    Examples:
      | role          |
      | Owner         |
      | Administrator |
