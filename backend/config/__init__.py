import pymysql

# Ensure Django's MySQL backend accepts PyMySQL on Python 3.x / Windows
pymysql.version_info = (2, 2, 7, 'final', 0)
pymysql.install_as_MySQLdb()
