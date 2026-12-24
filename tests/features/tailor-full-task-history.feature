Feature: A tailor's My Tasks page holds all of their work, not just the latest hundred invoices
  The tailor's jobs used to come from the hundred most recently updated invoices of the
  whole business, so older finished work dropped off the page while the figures and My Log,
  which read the full record, still counted it.

  Scenario: The tailor is given every job their name is on, and only theirs
    Then the tailor's production list should hold only jobs that name them
    And it should include every one of their jobs in the ordinary list

  Scenario: The task cards say how many tasks their pieces make up
    Given I am signed in as the Tailor
    When I open the My Tasks page
    Then each summary card should say how many tasks its pieces come to
