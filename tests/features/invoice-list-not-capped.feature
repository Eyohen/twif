Feature: Lists are not cut off at the latest hundred invoices
  An Owner whose account holds more than a hundred invoices lost the older ones,
  unpaid included, from the lists and the Awaiting Payment count, while a store
  with fewer than a hundred still saw all of its own.

  Scenario: The Owner's invoice list holds more than a hundred invoices
    Given more than a hundred invoices exist
    When the Owner's invoices are loaded
    Then more than a hundred invoices should come back
